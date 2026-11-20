import React from "react";

interface CardProps {
    children: React.ReactNode;
    className?: string;
    onClick?: () => void;
}

export const Card = ({ children, className = "", onClick }: CardProps) => {
    return (
        <div
            onClick={onClick}
            className={`rounded-2xl border border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-900 ${onClick ? "cursor-pointer hover:border-slate-300" : ""
                } ${className}`}
        >
            {children}
        </div>
    );
};

export const CardHeader = ({ children, className = "" }: CardProps) => (
    <div className={`p-5 pb-0 ${className}`}>{children}</div>
);

export const CardBody = ({ children, className = "" }: CardProps) => (
    <div className={`p-5 ${className}`}>{children}</div>
);

export const CardFooter = ({ children, className = "" }: CardProps) => (
    <div className={`p-5 pt-0 ${className}`}>{children}</div>
);
